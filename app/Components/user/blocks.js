import { Element } from '@craftjs/core';
import { Root } from '../core/Root';
import { Form, FormInputDropArea } from './Advanced/Form';
import { ShopFlexBox, ShopImage, ShopText } from './Advanced/ShopFlexBox';
import { Booking } from './booking/Booking';
import { FormInput } from './Input';
import { Button } from './Interactive/Button';
import { Link } from './Interactive/Link';
import { Box } from './Layout/Box';
import { FlexBox } from './Layout/FlexBox';
import { GridBox } from './Layout/GridBox';
import { Carousel } from './Media/Carousel';
import { Image } from './Media/Image';
import { Video } from './Media/Video';
import { NavBar, NavItem } from './Nav/NavBar';
import { Paragraph } from './Text/Paragraph';
import { Text } from './Text/Text';

// Every block a page can hold, by the name it is saved under.
export const blocks = {
  // The site editor used to save buttons under this name. Craft writes the last name
  // that fits, so this has to stay above "Button".
  CraftButton: Button,
  Root, Box, FlexBox, GridBox, Text, Paragraph, Button, Link, Image, Video, Carousel, NavBar, NavItem,
  Form, FormInput, FormInputDropArea, ShopFlexBox, ShopImage, ShopText, Booking, Element
};
